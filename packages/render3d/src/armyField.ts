/**
 * All armies and fleets in sight, drawn for one picture (January 2027): how large each is at this zoom
 * and among its neighbours, its men (`crowd.ts`), its standard (`standards.ts`) and the shade at their
 * feet (`underfoot.ts`).
 *
 * The form at each zoom: near, people; from further up the same people, plainer, under a standard that
 * keeps its size in the picture; from very far the people sink away and the standard alone is left.
 * All of it is a smooth function of the distance, so that nothing ever pops.
 */
import * as THREE from 'three';
import { Crowd, type Picture, type Soldier } from './crowd.ts';
import { Standards, type Standard } from './standards.ts';
import { ContactShade, spot, SPOT } from './underfoot.ts';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How large armies and agents are drawn: they grow with the distance so that they stay readable. */
export const unitScale = (dist: number): number => Math.min(10, Math.max(2, dist / 7.5));
/** How large standards are: they go on growing further out, a little less than the land shrinks. */
export const standardScale = (dist: number): number =>
  (dist <= 75 ? unitScale(dist) : 10 * (dist / 75) ** 0.8) * (0.84 + 0.5 * smooth(4, 24, dist));
/** People are left out from very far, where they would be specks: 1 whole, 0 gone. */
export const peopleAt = (dist: number): number => 1 - smooth(84, 150, dist);

/** An army is never drawn smaller than this among its neighbours, nor its standard. */
const CROWDED = 0.5;
const CROWDED_SIGN = 0.68;
/**
 * Armies close together make room for each other. How much of its ordinary size one keeps whose
 * neighbour is `d` tiles away, when together they would need `need`.
 */
export const roomFor = (d: number, need: number, least: number): number =>
  Math.min(1, Math.max(least, d / need));

export interface OnMap {
  obj: THREE.Object3D;
  x: number;
  z: number;
  y: number;
}
interface Near {
  o: THREE.Object3D;
  radius: number;
  size: number;
  sign: number;
}
interface Spots {
  key: string;
  men: readonly Soldier[];
  list: Float32Array;
}

export class ArmyField {
  readonly group = new THREE.Group();
  readonly crowd = new Crowd();
  readonly standards = new Standards();
  private readonly shade = new ContactShade();
  private readonly near = new THREE.Vector3();
  /** Whose standards are in the picture, and how large. */
  private readonly drawn: { o: THREE.Object3D; size: number }[] = [];
  private stamp = '';
  private readonly frustum = new THREE.Frustum();
  private readonly seenBy = new THREE.Matrix4();
  private readonly ball = new THREE.Sphere();

  constructor() {
    this.group.add(this.crowd.group, this.standards.group, this.shade.mesh);
  }

  /** Some in sight have no shape yet: draw again. */
  get more(): boolean {
    return this.crowd.more;
  }

  /** What the shaders can be made ready with while the map opens. */
  samples(): THREE.Object3D[] {
    return [this.crowd.sample(), ...this.standards.sample()];
  }

  /** How far an army reaches from its middle, as drawn now (for the ring round it). */
  static reach(o: THREE.Object3D): number {
    const half = o.userData['half'] as readonly [number, number] | undefined;
    return (half ? Math.hypot(half[0], half[1]) * 0.93 : 0.2) * o.scale.x;
  }

  /** Draws those in reach, whose groups are in place already. (`finish` comes after it.) */
  place(
    all: Iterable<OnMap>,
    p: Picture & { camera: THREE.Camera; chosen: THREE.Object3D | undefined },
  ): void {
    const size = unitScale(p.dist);
    const sign = standardScale(p.dist);
    const people = peopleAt(p.dist);
    const reach = p.dist * 2.2 + 8;
    const seen: Near[] = [];
    for (const { obj: o, z } of all) {
      o.scale.setScalar(size);
      if (!o.visible || !o.userData['standard']) continue;
      if (Math.hypot(o.position.x - p.tx, z - p.tz) >= reach) continue;
      const half = o.userData['half'] as readonly [number, number];
      // (A merged army walking into another takes up no room.)
      const radius = o.userData['ghost'] ? 0 : Math.max(half[0], half[1]) * 0.92 + 0.02;
      seen.push({ o, radius, size: 1, sign: 1 });
    }
    // Neighbours make room for each other.
    for (let i = 0; i < seen.length; i++) {
      const a = seen[i]!;
      if (!a.radius) continue;
      const { x, z } = a.o.position;
      for (let j = i + 1; j < seen.length; j++) {
        const b = seen[j]!;
        if (!b.radius) continue;
        const dx = Math.abs(b.o.position.x - x);
        const dz = Math.abs(b.o.position.z - z);
        const far = Math.max((a.radius + b.radius) * size, 0.2 * sign);
        if (dx >= far || dz >= far) continue;
        const d = Math.hypot(dx, dz);
        const k = roomFor(d, (a.radius + b.radius) * size, CROWDED);
        // (Flags are broader than high, and beside one another they need more room.)
        const s = roomFor(Math.max(dx / 0.17, dz / 0.19), sign, CROWDED_SIGN);
        a.size = Math.min(a.size, k);
        b.size = Math.min(b.size, k);
        a.sign = Math.min(a.sign, s);
        b.sign = Math.min(b.sign, s);
      }
    }
    const shown = people > 0.02;
    const shade = people * (1 - smooth(60, 110, p.dist)) * (p.low ? 0.75 : 0.9);
    this.crowd.begin(p);
    this.near.set(this.crowd.group.position.x, 0, this.crowd.group.position.z);
    this.standards.begin({ dist: p.dist, camera: p.camera }, this.near);
    this.shade.begin(shade, this.near);
    this.drawn.length = 0;
    let stamp = '';
    // Only those in the picture are drawn: with the length of their shadows and the height of their flags.
    const { camera } = p;
    this.frustum.setFromProjectionMatrix(
      this.seenBy.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    for (const s of seen) {
      const { o } = s;
      const men = o.userData['men'] as readonly Soldier[] | undefined;
      // (Ships do not sink away with the distance.)
      o.scale.setScalar(size * s.size * (men ? Math.max(0.02, people) : 1));
      this.ball.center.copy(o.position);
      this.ball.radius = ArmyField.reach(o) + 0.3 * o.scale.x + 0.5 * sign;
      if (!this.frustum.intersectsSphere(this.ball)) continue;
      if (men && shown) {
        this.crowd.army(o, men);
        if (shade > 0.01) {
          const spots = this.spots(o, men, p);
          this.shade.add(spots.list);
          stamp += `${o.id}:${spots.key};`;
        }
      }
      this.drawn.push({ o, size: sign * s.sign });
      this.standards.add(o, o.userData['standard'] as Standard, sign * s.sign, o === p.chosen);
    }
    this.standards.end();
    this.shade.end(stamp !== this.stamp);
    this.stamp = stamp;
  }

  /**
   * The army or fleet whose flag or plate is at a place in the picture: from far away they are all
   * that is seen of it, so a player clicks on them. Of several the one drawn in front.
   */
  flagAt(
    x: number,
    y: number,
    project: (x: number, y: number, z: number) => { x: number; y: number; on: boolean },
  ): THREE.Object3D | null {
    let front: { o: THREE.Object3D; z: number } | null = null;
    for (const { o, size } of this.drawn) {
      const standard = o.userData['standard'] as Standard | undefined;
      if (!standard) continue;
      const [a, b] = this.standards.hangs(o, standard, size);
      const [p, q] = [project(a.x, a.y, a.z), project(b.x, b.y, b.z)];
      if (!p.on && !q.on) continue;
      if (x < Math.min(p.x, q.x) || x > Math.max(p.x, q.x)) continue;
      if (y < Math.min(p.y, q.y) || y > Math.max(p.y, q.y)) continue;
      if (!front || o.position.z > front.z) front = { o, z: o.position.z };
    }
    return front?.o ?? null;
  }

  /** When everybody has come, also those who belong to no army: how many shapes were made. */
  finish(): number {
    return this.crowd.end();
  }

  /** The shade at the feet of an army's men, kept as long as it stands still. */
  private spots(o: THREE.Object3D, men: readonly Soldier[], p: Picture): Spots {
    const { x, z } = o.position;
    const turn = o.rotation.y;
    const k = o.scale.x;
    const key = `${x},${z},${turn},${k},${this.near.x},${this.near.z}`;
    const old = o.userData['spots'] as Spots | undefined;
    if (old && old.key === key && old.men === men) return old;
    const list =
      old?.list.length === men.length * SPOT ? old.list : new Float32Array(men.length * SPOT);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    men.forEach((m, i) => {
      const beast = m.model.seat[2];
      const big = m.model.key.startsWith('elephant') || m.model.key.startsWith('siege');
      const long = (big ? 0.1 : beast ? 0.072 : 0.028) * k;
      spot(
        list,
        i,
        x + (c * m.x + s * m.z) * k,
        z + (c * m.z - s * m.x) * k,
        turn + m.turn,
        long,
        beast || big ? 0.62 : 0.74,
        p.ground,
        this.near,
      );
    });
    const spots = { key, men, list };
    o.userData['spots'] = spots;
    return spots;
  }
}
