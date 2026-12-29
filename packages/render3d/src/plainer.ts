/**
 * Speed pass 5: towns as they are seen from far away. There a point on the screen is larger than a
 * chimney or a window, yet all of them were drawn. A town for the distance has the same houses, walls
 * and fields in the same places, heights and colours, of far fewer faces: the pen that draws them
 * takes simpler shapes (`Pen.far`), and the finished pieces (churches, monuments, ships) are made
 * simpler here.
 */
import * as THREE from 'three';

/**
 * The smallest thing drawn in such a town: its two longer sides multiplied, in town units (a house is
 * 0.02 to 0.04 wide). It covers a third of a point where these towns begin (see towns.ts).
 */
const LEAST = 6e-5;
/** Whether a thing of these sides cannot be seen from far away. */
export const unseen = (a: number, b: number, c: number): boolean =>
  Math.max(a * b, b * c, c * a) < LEAST;

/** Corners of a round piece closer together than this become one (it is less than half a point). */
const CLOSE = 0.006;
/** Faces that look narrower than this are left out: the edge of a slab, the riser of a step. */
const NARROW = 0.001;
/** How much of a face is seen, of one that lies flat and of one that stands: the camera looks down. */
const [FLAT, STANDING] = [0.9, 0.42];
/**
 * The undersides of a roof are not seen, but they throw its shadow (the sun's picture is drawn of the
 * faces turned away from it). They are kept where a piece as large as this, seen from above, stands
 * as high above the ground as this.
 */
const [SHADES, ALOFT] = [2e-4, 0.006];
/** Corners of a box. Pieces of no more than these keep their corners where they are. */
const BOX = 36;

const SIZES = { normal: 3, color: 3, wave: 1, surf: 1 } as const;
const NAMES = Object.keys(SIZES) as (keyof typeof SIZES)[];

/** Finished pieces as one shape without what cannot be seen from far above. */
export function plainer(
  parts: readonly THREE.BufferGeometry[],
  ground: (x: number, z: number) => number,
): THREE.BufferGeometry | null {
  const most = parts.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const pos = new Float32Array(most * 3);
  const out = NAMES.map((k) => new Float32Array(most * SIZES[k]));
  let n = 0;
  for (const g of parts) {
    let p = g.getAttribute('position').array as Float32Array;
    // (A detail that found no place, its position not a number, is left out as in `mergeParts`.)
    if (!p.length || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    if (unseen(max.x - min.x, max.y - min.y, max.z - min.z)) continue;
    const shades =
      (max.x - min.x) * (max.z - min.z) > SHADES &&
      min.y - ground((min.x + max.x) / 2, (min.z + max.z) / 2) > ALOFT;
    if (p.length > BOX * 3) p = gathered(p, min.toArray(), max.toArray());
    const from = NAMES.map((k) => g.getAttribute(k).array);
    for (let i = 0; i < p.length; i += 9) {
      const [ux, uy, uz] = [p[i + 3]! - p[i]!, p[i + 4]! - p[i + 1]!, p[i + 5]! - p[i + 2]!];
      const [vx, vy, vz] = [p[i + 6]! - p[i]!, p[i + 7]! - p[i + 1]!, p[i + 8]! - p[i + 2]!];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      // (One that hangs over is seen less than one that stands, an underside never.)
      const seen = (y < 0 && shades ? -y : y) * FLAT + Math.hypot(x, z) * STANDING;
      const long = Math.max(
        Math.hypot(ux, uy, uz),
        Math.hypot(vx, vy, vz),
        Math.hypot(ux - vx, uy - vy, uz - vz),
      );
      if (!(seen > NARROW * long)) continue;
      for (let c = 0; c < 9; c++) pos[n * 3 + c] = p[i + c]!;
      for (let j = 0; j < NAMES.length; j++) {
        const [a, b, s] = [from[j]!, out[j]!, SIZES[NAMES[j]!]];
        for (let c = 0; c < s * 3; c++) b[n * s + c] = a[(i / 3) * s + c]!;
      }
      n += 3;
    }
  }
  if (!n) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, n * 3), 3));
  NAMES.forEach((k, j) => {
    const s = SIZES[k];
    g.setAttribute(k, new THREE.BufferAttribute(out[j]!.subarray(0, n * s), s));
  });
  return g;
}

/**
 * The corners of a round or finely made piece, those close together become one in their middle. It
 * stays as high as it was, and as large when seen from above.
 */
function gathered(p: Float32Array, low: number[], high: number[]): Float32Array {
  const side = low.map((x, k) => high[k]! - x);
  // (Two rows at least, so that a thin thing is not pressed flat; no more than a key has room for.)
  const rows = side.map((s) => (s > 0 ? Math.min(1000, Math.max(1, Math.round(s / CLOSE))) : 0));
  const cubes = new Map<number, number>();
  const at: number[] = [];
  const of = new Uint32Array(p.length / 3);
  for (let i = 0; i < of.length; i++) {
    let key = 0;
    for (let k = 0; k < 3; k++) {
      const n = rows[k]!;
      key = key * 1024 + (n && Math.round(((p[i * 3 + k]! - low[k]!) / side[k]!) * n));
    }
    let c = cubes.get(key);
    if (c === undefined) {
      cubes.set(key, (c = at.length));
      at.push(0, 0, 0, 0);
    }
    of[i] = c;
    for (let k = 0; k < 3; k++) at[c + k]! += p[i * 3 + k]!;
    at[c + 3]!++;
  }
  const q = new Float32Array(p.length);
  let bottom = Infinity;
  let top = -Infinity;
  for (let i = 0; i < of.length; i++) {
    const c = of[i]!;
    for (let k = 0; k < 3; k++) q[i * 3 + k] = at[c + k]! / at[c + 3]!;
    bottom = Math.min(bottom, q[i * 3 + 1]!);
    top = Math.max(top, q[i * 3 + 1]!);
  }
  const taller = side[1]! / (top - bottom || 1);
  // (Only a small thing has shrunk by so much that it shows.)
  const small = Math.max(rows[0]!, rows[2]!) <= 3;
  const wider = small ? Math.min(1.7, Math.sqrt(fromAbove(p) / (fromAbove(q) || 1)) || 1) : 1;
  const [x, z] = [(low[0]! + high[0]!) / 2, (low[2]! + high[2]!) / 2];
  for (let i = 0; i < q.length; i += 3) {
    q[i] = x + (q[i]! - x) * wider;
    q[i + 1] = low[1]! + (q[i + 1]! - bottom) * taller;
    q[i + 2] = z + (q[i + 2]! - z) * wider;
  }
  return q;
}

/** How large the faces of a piece are together as seen from above. */
function fromAbove(p: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < p.length; i += 9)
    sum += Math.max(
      0,
      (p[i + 5]! - p[i + 2]!) * (p[i + 6]! - p[i]!) - (p[i + 3]! - p[i]!) * (p[i + 8]! - p[i + 2]!),
    );
  return sum;
}
