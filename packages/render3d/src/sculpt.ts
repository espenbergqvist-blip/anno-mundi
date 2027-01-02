/**
 * The modelling clay of soldiers and their animals (January 2027): shapes are written in
 * centimetres of a man of 175 cm, each point tied to one or two bones, painted with a colour, a
 * kind of surface (cloth, mail, leather …) and where its colour comes from (its own, the realm's,
 * the man's skin …). One finished shape is drawn for every soldier who looks like it (`crowd.ts`).
 *
 * x is forward, y up, z to the right hand. Nothing here knows of cultures (see `dress.ts`).
 */
import * as THREE from 'three';
import type { RGB } from './geometry.ts';

/** One centimetre in the map's units: a man of 175 cm is 0.092 tall. */
export const CM = 0.092 / 175;

export type P3 = readonly [number, number, number];
/** A bone, or two with the share of the first. Numbers: see `skeleton.ts`. */
export type Bone = number | readonly [first: number, second: number, share: number];

/** What a surface is made of: the crowd's shader draws its weave, rings, plates or grain. */
export const SURFACES = {
  plain: 0,
  cloth: 1,
  quilt: 2,
  mail: 3,
  lamellar: 4,
  iron: 5,
  leather: 6,
  wood: 7,
  skin: 8,
  hair: 9,
  hide: 10,
  feather: 11,
  studded: 12,
  scale: 13,
  gilt: 14,
  straw: 15,
  /** The thick folded skin of elephants. */
  creased: 16,
} as const;
export type Surface = keyof typeof SURFACES;

/**
 * Where a colour comes from. `own`: the paint's. `cloth`: the paint's, a little different on every
 * man; `dyes`: of one of four natural dyes, which the men of a unit share out. `realm`: the owner's colour; `contrast`: dark or pale, whichever stands out from it. `skin`,
 * `hair`, `coat` (of the horse) and `mane` are the man's or beast's own; the paint only shades them.
 */
export const SLOTS = {
  own: 0,
  realm: 1,
  contrast: 2,
  skin: 3,
  hair: 4,
  coat: 5,
  mane: 6,
  cloth: 7,
  dyes: 8,
} as const;
export type Slot = keyof typeof SLOTS;

export interface Paint {
  rgb: RGB;
  slot: Slot;
  surface: Surface;
}
/** Shading for colours that come from the man: 1 leaves them as they are. */
const grey = (k: number): RGB => [k * 200, k * 200, k * 200];
export const paint = (rgb: RGB, surface: Surface = 'cloth', slot: Slot = 'own'): Paint => ({
  rgb,
  slot,
  surface,
});
export const realm = (surface: Surface = 'cloth', k = 1): Paint => paint(grey(k), surface, 'realm');
export const contrast = (surface: Surface = 'cloth', k = 1): Paint =>
  paint(grey(k), surface, 'contrast');
export const skin = (k = 1): Paint => paint(grey(k), 'skin', 'skin');
export const hair = (k = 1): Paint => paint(grey(k), 'hair', 'hair');
export const coat = (k = 1): Paint => paint(grey(k), 'hide', 'coat');
export const mane = (k = 1): Paint => paint(grey(k), 'hair', 'mane');
export const darker = (p: Paint, k: number): Paint => ({
  ...p,
  rgb: [Math.min(255, p.rgb[0] * k), Math.min(255, p.rgb[1] * k), Math.min(255, p.rgb[2] * k)],
});

/** The metals, woods and hides of the art guide (section 1). */
export const IRON = paint([128, 130, 134], 'iron');
export const POLISH = paint([172, 176, 182], 'iron');
export const MAIL = paint([104, 107, 112], 'mail');
export const BRONZE = paint([158, 118, 62], 'gilt');
export const GILT = paint([196, 156, 72], 'gilt');
export const LEATHER = paint([98, 68, 44], 'leather');
export const RAWHIDE = paint([176, 150, 112], 'leather');
export const WOOD = paint([120, 90, 58], 'wood');
export const LINEN = paint([212, 203, 182], 'cloth');
export const WOOL = paint([138, 122, 98], 'cloth');

/** How finely a figure is made: 0 near the camera, 1 in the middle, 2 far away, 3 a few dots high. */
export type Detail = 0 | 1 | 2 | 3;
export const DETAILS: readonly Detail[] = [0, 1, 2, 3];

/** One ring of a limb or body. */
export interface Ring {
  at: P3;
  /** Half its depth (front to back; of a lying body: up and down) and half its width. */
  r: number | readonly [number, number];
  bone?: Bone;
  paint?: Paint;
  /** 1 in full light, less in folds and under the arms. */
  ao?: number;
}
export interface LoftOptions {
  /** Closes the first and last ring: by how much the middle stands out (false: open). */
  caps?: readonly [number | false, number | false];
  /** Widens or narrows the ring at an angle (0 in front, π/2 to the right). */
  shape?: (angle: number, ring: number) => number;
  /** Only from one angle to another (an open cloak, a mail curtain). */
  arc?: readonly [number, number];
  /** Chooses bones point by point (skirts follow the nearer leg). */
  bones?: (p: P3, ring: number) => Bone;
  /** How much the points move in the wind, 0 to 1. */
  wave?: (ring: number, angle: number) => number;
  /** What "front" is for the ring's depth (default +x; for a body lying along x: +y). */
  front?: P3;
}

const v3 = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * The rings worth keeping of a body a few dots high: none of what is smaller than a hand, else
 * every other one and those where the colour changes.
 */
function fewer(rings: readonly Ring[], color: Paint): number[] {
  const mean = (r: Ring) => (typeof r.r === 'number' ? r.r : (r.r[0] + r.r[1]) / 2);
  let run = 0;
  rings.forEach((r, i) => {
    if (i) run += v3(r.at).distanceTo(v3(rings[i - 1]!.at));
  });
  const wide = rings.reduce((s, r) => s + mean(r), 0) / rings.length;
  if (run * wide < 42 || (run < 7 && wide < 12)) return [];
  const last = rings.length - 1;
  return rings.flatMap((r, i) => {
    const turn = (r.paint ?? color) !== (rings[i - 1]?.paint ?? color);
    return i === 0 || i === last || turn || (i % 2 === 0 && last > 2) ? [i] : [];
  });
}

export class Sculpt {
  private readonly pos: number[] = [];
  private readonly nor: number[] = [];
  private readonly tone: number[] = [];
  private readonly mat: number[] = [];
  private readonly bones: number[] = [];
  private readonly uv: number[] = [];
  private readonly index: number[] = [];
  private frame: THREE.Matrix4 | null = null;
  private option = 0;
  private bone: Bone = 0;
  private readonly tmp = new THREE.Vector3();

  constructor(private level: Detail) {}
  get detail(): Detail {
    return this.level;
  }

  /** Near the camera: faces, straps and seams are worth their triangles. */
  get fine(): boolean {
    return this.detail === 0;
  }
  /** Not far away: limbs have joints and helmets their parts. */
  get middling(): boolean {
    return this.detail <= 1;
  }
  get triangles(): number {
    return this.index.length / 3;
  }
  /** Sides of something round: `n` near by, fewer further off. */
  sides(n: number): number {
    if (this.detail === 3) return n > 10 ? 4 : 3;
    return this.detail === 0
      ? n
      : Math.max(this.detail === 1 ? 5 : 4, Math.round(n * (this.detail === 1 ? 0.6 : 0.4)));
  }

  /** Everything made by `make` hangs on this bone, unless it names its own. */
  on(bone: Bone, make: () => void): void {
    const before = this.bone;
    this.bone = bone;
    make();
    this.bone = before;
  }

  /** Everything made by `make` is moved by `m` (within other such moves). */
  moved(m: THREE.Matrix4, make: () => void): void {
    const before = this.frame;
    this.frame = before ? before.clone().multiply(m) : m;
    make();
    this.frame = before;
  }
  /** Shifted, and turned (radians) about x, then y, then z. */
  placed(at: P3, turn: P3, make: () => void, scale = 1): void {
    const m = new THREE.Matrix4().compose(
      v3(at),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])),
      new THREE.Vector3(scale, scale, scale),
    );
    this.moved(m, make);
  }

  /**
   * One of several looks within one shape: of the men who share it, only those whose lot in `group`
   * (0 headgear, 1 hair and beard, 2 shield and arms, 3 the rest) is `choice` of `of` show it.
   */
  choice(group: 0 | 1 | 2 | 3, choice: number, of: number, make: () => void): void {
    if (of <= 1) return make();
    const before = this.option;
    this.option = 1 + group * 16 + Math.min(3, choice) * 4 + (Math.min(4, of) - 1);
    make();
    this.option = before;
  }

  /**
   * A man who keeps one pose for good and hangs wholly on one bone: the driver on an elephant's neck.
   * `pose`: his bones as `poseMan` gives them; `at` where his hips (0, 96, 0) come to be.
   */
  frozen(pose: readonly THREE.Matrix4[], at: P3, bone: Bone, make: () => void): void {
    const before = this.held;
    this.held = { pose, at: [at[0], at[1] - 96, at[2]], bone };
    // (He is one of many on the same beast: a little plainer than one who walks.)
    const level = this.level;
    if (level < 2) this.level = (level + 1) as Detail;
    make();
    this.level = level;
    this.held = before;
  }
  private held: { pose: readonly THREE.Matrix4[]; at: P3; bone: Bone } | null = null;

  private vertex(p: P3, b: Bone, c: Paint, ao: number, u: number, v: number, wave: number): number {
    const t = this.tmp.set(p[0], p[1], p[2]);
    if (this.frame) t.applyMatrix4(this.frame);
    if (this.held) {
      const { pose, at, bone } = this.held;
      const [i, j, k] = typeof b === 'number' ? [b, b, 1] : b;
      const u = t.clone().applyMatrix4(pose[j]!);
      t.applyMatrix4(pose[i]!).lerp(u, 1 - k);
      t.set(t.x + at[0], t.y + at[1], t.z + at[2]);
      b = bone;
    }
    this.pos.push(t.x, t.y, t.z);
    this.nor.push(0, 0, 0);
    this.tone.push(c.rgb[0], c.rgb[1], c.rgb[2], clamp(ao, 0, 1) * 255);
    this.mat.push(SURFACES[c.surface], SLOTS[c.slot], this.option, 0);
    if (typeof b === 'number') this.bones.push(b, b, 255, clamp(wave, 0, 1) * 255);
    else this.bones.push(b[0], b[1], clamp(b[2], 0, 1) * 255, clamp(wave, 0, 1) * 255);
    this.uv.push(u, v);
    return this.pos.length / 3 - 1;
  }

  private face(a: number, b: number, c: number): void {
    const p = this.pos;
    const [ax, ay, az] = [p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!];
    const [ux, uy, uz] = [p[b * 3]! - ax, p[b * 3 + 1]! - ay, p[b * 3 + 2]! - az];
    const [vx, vy, vz] = [p[c * 3]! - ax, p[c * 3 + 1]! - ay, p[c * 3 + 2]! - az];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    if (x * x + y * y + z * z < 1e-9) return;
    this.index.push(a, b, c);
    for (const i of [a, b, c]) {
      this.nor[i * 3]! += x;
      this.nor[i * 3 + 1]! += y;
      this.nor[i * 3 + 2]! += z;
    }
  }

  /** A surface of nu × nv cells; `wrap` joins the last column to the first. */
  sheet(
    nu: number,
    nv: number,
    at: (
      i: number,
      j: number,
    ) => {
      p: P3;
      u: number;
      v: number;
      paint: Paint;
      bone?: Bone;
      ao?: number;
      wave?: number;
    },
    wrap = false,
  ): void {
    const ids: number[] = [];
    // (Where the ring closes, the points lie twice, for the pattern; their light is made one.)
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const q = at(i, j);
        ids.push(this.vertex(q.p, q.bone ?? this.bone, q.paint, q.ao ?? 1, q.u, q.v, q.wave ?? 0));
      }
    const w = nu + 1;
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const [a, b, c, d] = [
          ids[j * w + i]!,
          ids[j * w + i + 1]!,
          ids[(j + 1) * w + i]!,
          ids[(j + 1) * w + i + 1]!,
        ];
        this.face(a, c, b);
        this.face(b, c, d);
      }
    if (wrap)
      for (let j = 0; j <= nv; j++) {
        const [a, b] = [ids[j * w]! * 3, ids[j * w + nu]! * 3];
        for (let k = 0; k < 3; k++) {
          const n = this.nor[a + k]! + this.nor[b + k]!;
          this.nor[a + k] = this.nor[b + k] = n;
        }
      }
  }

  /** A body through rings: limbs, torsos, skirts, helmets, shafts. */
  loft(all: readonly Ring[], sides: number, color: Paint, o: LoftOptions = {}): void {
    const n = this.sides(sides);
    const which = this.detail === 3 ? fewer(all, color) : all.map((_, i) => i);
    if (!which.length) return;
    const rings = which.map((i) => all[i]!);
    const pts = rings.map((r) => v3(r.at));
    const front0 = o.front ? v3(o.front) : new THREE.Vector3(1, 0, 0);
    const frames = pts.map((p, j) => {
      const t = (pts[j + 1] ?? p)
        .clone()
        .sub(pts[j - 1] ?? p)
        .normalize();
      // The ring's own front: as near to the wished one as its plane allows.
      const f = front0.clone().addScaledVector(t, -front0.dot(t));
      if (f.lengthSq() < 0.05) f.set(0, 1, 0).addScaledVector(t, -t.y);
      if (f.lengthSq() < 0.05) f.set(0, 0, 1).addScaledVector(t, -t.z);
      f.normalize();
      const s = f.clone().cross(t).normalize();
      return { f, s };
    });
    let run = 0;
    const along = pts.map((p, j) => (run += j ? p.distanceTo(pts[j - 1]!) : 0));
    const [a0, a1] = o.arc ?? [0, Math.PI * 2];
    const caps = o.caps ?? [false, false];
    const size = (j: number): [number, number] => {
      const r = rings[j]!.r;
      return typeof r === 'number' ? [r, r] : [r[0], r[1]];
    };
    const mean = rings.reduce((s, _, j) => s + size(j)[0] + size(j)[1], 0) / rings.length / 2;
    const point = (i: number, j: number) => {
      const a = lerp(a0, a1, i / n);
      const [rf, rs] = size(j);
      const k = o.shape?.(a, which[j]!) ?? 1;
      const { f, s } = frames[j]!;
      const c = pts[j]!;
      const [x, y] = [Math.cos(a) * rf * k, Math.sin(a) * rs * k];
      const p: P3 = [c.x + f.x * x + s.x * y, c.y + f.y * x + s.y * y, c.z + f.z * x + s.z * y];
      const ring = rings[j]!;
      const bone = o.bones?.(p, which[j]!) ?? ring.bone;
      const wave = o.wave?.(which[j]!, a);
      return {
        p,
        u: a * mean,
        v: along[j]!,
        paint: ring.paint ?? color,
        ...(bone === undefined ? {} : { bone }),
        ...(ring.ao === undefined ? {} : { ao: ring.ao }),
        ...(wave === undefined ? {} : { wave }),
      };
    };
    const end = (j: number, out: number | false, first: boolean) => {
      if (out === false) return;
      const c = pts[j]!;
      const t = (
        first ? pts[0]!.clone().sub(pts[1]!) : pts[j]!.clone().sub(pts[j - 1]!)
      ).normalize();
      const mid = c.clone().addScaledVector(t, out);
      const ring = rings[j]!;
      const m = this.vertex(
        [mid.x, mid.y, mid.z],
        ring.bone ?? this.bone,
        ring.paint ?? color,
        ring.ao ?? 1,
        0,
        along[j]! + (first ? -1 : 1) * out,
        0,
      );
      const rim = Array.from({ length: n + 1 }, (_, i) => {
        const q = point(i, j);
        return this.vertex(q.p, q.bone ?? this.bone, q.paint, q.ao ?? 1, q.u, q.v, q.wave ?? 0);
      });
      for (let i = 0; i < n; i++)
        if (first) this.face(m, rim[i]!, rim[i + 1]!);
        else this.face(m, rim[i + 1]!, rim[i]!);
    };
    this.sheet(n, rings.length - 1, point, !o.arc);
    end(0, caps[0], true);
    end(rings.length - 1, caps[1], false);
  }

  /** A round bar from `a` to `b`. */
  bar(a: P3, b: P3, ra: number, rb: number, color: Paint, sides = 6, bone?: Bone): void {
    const ring = bone === undefined ? {} : { bone };
    this.loft(
      [
        { at: a, r: ra, ...ring },
        { at: b, r: rb, ...ring },
      ],
      sides,
      color,
      { caps: [0, 0] },
    );
  }

  /** An egg of these half sizes. */
  blob(at: P3, r: P3, color: Paint, sides = 8, rings = 5, ao = 1): void {
    const n = this.fine ? rings : Math.max(3, rings - 2);
    const list: Ring[] = [];
    for (let j = 1; j < n; j++) {
      const a = (j / n) * Math.PI;
      list.push({
        at: [at[0], at[1] - Math.cos(a) * r[1], at[2]],
        r: [Math.sin(a) * r[0], Math.sin(a) * r[2]],
        ao,
      });
    }
    const top = r[1] * (1 - Math.cos(Math.PI / n));
    this.loft(list, sides, color, { caps: [top, top] });
  }

  /** A block between two corners. */
  block(a: P3, b: P3, color: Paint, ao = 1): void {
    if (this.detail === 3 && Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) < 12) return;
    const c = (x: number, y: number, z: number): P3 => [
      x ? b[0] : a[0],
      y ? b[1] : a[1],
      z ? b[2] : a[2],
    ];
    const sides: [P3, P3, P3, P3][] = [
      [c(0, 1, 0), c(0, 1, 1), c(1, 1, 0), c(1, 1, 1)],
      [c(0, 0, 1), c(0, 0, 0), c(1, 0, 1), c(1, 0, 0)],
      [c(1, 0, 0), c(1, 1, 0), c(1, 0, 1), c(1, 1, 1)],
      [c(0, 1, 0), c(0, 0, 0), c(0, 1, 1), c(0, 0, 1)],
      [c(0, 1, 1), c(0, 0, 1), c(1, 1, 1), c(1, 0, 1)],
      [c(0, 0, 0), c(0, 1, 0), c(1, 0, 0), c(1, 1, 0)],
    ];
    for (const [p, q, r, s] of sides) {
      const [i, j, k, l] = [p, q, r, s].map((x, n) =>
        this.vertex(x, this.bone, color, ao, (n % 2) * 4, n > 1 ? 4 : 0, 0),
      ) as [number, number, number, number];
      this.face(i, j, k);
      this.face(j, l, k);
    }
  }

  /** A thin face with a front and a back: a blade, a pennon, an ear. */
  leaf(points: readonly P3[], color: Paint, wave?: (i: number) => number): void {
    const ids = points.map((p, i) =>
      this.vertex(p, this.bone, color, 1, p[0], p[1], wave?.(i) ?? 0),
    );
    for (let i = 1; i < ids.length - 1; i++) this.face(ids[0]!, ids[i]!, ids[i + 1]!);
  }

  /** The finished shape, in the map's units. Attributes as `crowd.ts` reads them. */
  finish(): THREE.InstancedBufferGeometry {
    const n = this.pos.length / 3;
    const pos = new Float32Array(n * 3);
    const nor = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const [x, y, z] = [this.nor[i * 3]!, this.nor[i * 3 + 1]!, this.nor[i * 3 + 2]!];
      const l = Math.hypot(x, y, z) || 1;
      nor.set([(x / l) * 127, (y / l) * 127, (z / l) * 127, 0], i * 4);
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = this.pos[i * 3 + k]! * CM;
    }
    const g = new THREE.InstancedBufferGeometry();
    const bytes = (l: number[], norm: boolean) =>
      new THREE.BufferAttribute(
        Uint8Array.from(l, (x) => Math.round(x)),
        4,
        norm,
      );
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('aTone', bytes(this.tone, true));
    g.setAttribute('aMat', bytes(this.mat, false));
    g.setAttribute('aBone', bytes(this.bones, false));
    g.setAttribute('aUv', new THREE.BufferAttribute(Float32Array.from(this.uv), 2));
    g.setIndex(
      new THREE.BufferAttribute(
        n > 65535 ? Uint32Array.from(this.index) : Uint16Array.from(this.index),
        1,
      ),
    );
    return g;
  }
}
