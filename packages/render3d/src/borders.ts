/**
 * Realm borders on the 3D map as smooth ribbons (graphics pass, December 2026). The frontier
 * between two realms is traced along the tile edges, the edges are chained into lines, and each
 * line is drawn as one flowing curve, so borders sweep across the land instead of running
 * in tile steps. Each side of a frontier is drawn in its own realm's colour; the ribbons lie on
 * the ground and keep the same width on screen at every zoom (the shader widens them with the
 * camera distance).
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';

/** Ribbon width in world units per unit of camera distance (about two pixels on screen). */
export const borderWidth = { value: 0.1 };
/** Lift above the ground (grows with the camera distance, where the far terrain is coarser). */
export const borderLift = { value: 0.02 };

interface Edge {
  /** Corner keys (row × (cols + 1) + col, columns wrapped). */
  a: number;
  b: number;
  /** Colour index on the left and on the right when walking from a to b. */
  left: number;
  right: number;
  used: boolean;
}

/**
 * Builds the border ribbons for a set of realm colours (`regionColors[regionIndex]`, null for no
 * owner). Returns null when no land frontier exists.
 */
export function buildBorders(
  map: MapInput,
  f: HeightField,
  regionColors: readonly (string | null)[],
): THREE.Mesh | null {
  const work = borderSteps(map, f, regionColors);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** The same work in small steps (speed pass 4: all at once it held a picture up for 30 ms). */
export function* borderSteps(
  map: MapInput,
  f: HeightField,
  regionColors: readonly (string | null)[],
): Generator<void, THREE.Mesh | null, void> {
  const cols = map.cols;
  const rows = map.rows;
  // Colour index per tile (0 = no owner), one entry per distinct colour.
  const palette: THREE.Color[] = [new THREE.Color(0, 0, 0)];
  const indexOf = new Map<string, number>();
  const regionIdx = new Int32Array(regionColors.length);
  regionColors.forEach((css, i) => {
    if (!css) return;
    let k = indexOf.get(css);
    if (k === undefined) {
      k = palette.length;
      palette.push(new THREE.Color(css));
      indexOf.set(css, k);
    }
    regionIdx[i] = k;
  });
  const owner = new Int32Array(cols * rows);
  for (let i = 0; i < owner.length; i++) {
    const r = map.region[i] ?? 0;
    owner[i] = r < regionIdx.length ? regionIdx[r]! : 0;
  }
  const W = cols + 1;
  const corner = (c: number, r: number) => r * W + (((c % cols) + cols) % cols);
  const edges: Edge[] = [];
  const at = new Map<number, number[]>();
  const add = (a: number, b: number, left: number, right: number) => {
    const id = edges.length;
    edges.push({ a, b, left, right, used: false });
    (at.get(a) ?? at.set(a, []).get(a)!).push(id);
    (at.get(b) ?? at.set(b, []).get(b)!).push(id);
  };
  for (let r = 0; r < rows; r++) {
    if (r % 32 === 0) yield;
    for (let c = 0; c < cols; c++) {
      const o = owner[r * cols + c]!;
      // East edge (between this tile and the next column): walking north to south.
      const e = owner[r * cols + ((c + 1) % cols)]!;
      if (o && e && o !== e) add(corner(c + 1, r), corner(c + 1, r + 1), e, o);
      // South edge (between this row and the next): walking west to east.
      if (r + 1 < rows) {
        const s = owner[(r + 1) * cols + c]!;
        if (o && s && o !== s) add(corner(c, r + 1), corner(c + 1, r + 1), o, s);
      }
    }
  }
  if (!edges.length) return null;
  const pos = (key: number): [number, number] => [key % W, Math.floor(key / W)];

  // Chain edges into lines: a line stops at a junction (a corner with other than two edges) or
  // where the pair of realms on its two sides changes.
  const lines: { pts: [number, number][]; left: number; right: number; closed: boolean }[] = [];
  const otherEnd = (e: Edge, k: number) => (e.a === k ? e.b : e.a);
  for (const start of edges) {
    if (start.used) continue;
    if (lines.length % 64 === 0) yield;
    start.used = true;
    const pair = (e: Edge, from: number) => (e.a === from ? [e.left, e.right] : [e.right, e.left]);
    const [left, right] = [start.left, start.right];
    const forward: number[] = [start.a, start.b];
    const extend = (list: number[], atEnd: boolean) => {
      for (;;) {
        const tip = atEnd ? list[list.length - 1]! : list[0]!;
        const prev = atEnd ? list[list.length - 2]! : list[1]!;
        const here = at.get(tip)!;
        if (here.length !== 2) return;
        const nextId = here.find((id) => !edges[id]!.used && otherEnd(edges[id]!, tip) !== prev);
        if (nextId === undefined) return;
        const next = edges[nextId]!;
        const [l, r] = atEnd ? pair(next, tip) : pair(next, otherEnd(next, tip));
        if (l !== left || r !== right) return;
        next.used = true;
        if (atEnd) list.push(otherEnd(next, tip));
        else list.unshift(otherEnd(next, tip));
      }
    };
    extend(forward, true);
    extend(forward, false);
    const closed = forward.length > 3 && forward[0] === forward[forward.length - 1];
    // Unwrap columns so a line crossing the date line stays continuous.
    const pts: [number, number][] = [];
    let lastX = 0;
    forward.forEach((k, i) => {
      const [x0, y] = pos(k);
      let x = x0;
      if (i > 0) {
        while (x - lastX > cols / 2) x -= cols;
        while (lastX - x > cols / 2) x += cols;
      }
      lastX = x;
      pts.push([x, y]);
    });
    lines.push({ pts, left, right, closed });
  }

  // Round each line. The middles of the tile edges already lie on a straight slope where the tiles
  // make a staircase; a few averaging passes then draw it as one flowing curve. It never leaves the
  // two rows of tiles it divides. Open lines keep their ends, on junctions shared with others.
  const flowing = (pts: [number, number][], closed: boolean): [number, number][] => {
    let p: [number, number][] = [];
    if (!closed) p.push(pts[0]!);
    for (let i = 0; i < pts.length - 1; i++)
      p.push([(pts[i]![0] + pts[i + 1]![0]) / 2, (pts[i]![1] + pts[i + 1]![1]) / 2]);
    if (!closed) p.push(pts[pts.length - 1]!);
    const n = p.length;
    for (let it = 0; it < 3; it++)
      p = p.map((q, i) => {
        if (!closed && (i === 0 || i === n - 1)) return q;
        const a = p[(i - 1 + n) % n]!;
        const b = p[(i + 1) % n]!;
        return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4];
      });
    // Fine points on a curve through them.
    const out: [number, number][] = [];
    const at = (i: number) => (closed ? p[(i + n) % n]! : p[Math.min(n - 1, Math.max(0, i))]!);
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++)
      for (let k = 0; k < 5; k++) {
        const t = k / 5;
        const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
        const cr = (q: 0 | 1) =>
          0.5 *
          (2 * b[q] +
            (c[q] - a[q]) * t +
            (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
            (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
        out.push([cr(0), cr(1)]);
      }
    out.push(closed ? out[0]! : p[n - 1]!);
    return out;
  };

  const P: number[] = [];
  const S: number[] = [];
  const C: number[] = [];
  const I: number[] = [];
  let drawn = 0;
  for (const line of lines) {
    if (drawn++ % 16 === 0) yield;
    const pts = flowing(line.pts, line.closed);
    if (pts.length < 2) continue;
    const cl = palette[line.left]!;
    const cr = palette[line.right]!;
    // Each point: four vertices across the ribbon (outer left, centre, centre, outer right), so
    // each half takes its own realm's colour with a crisp seam in the middle.
    const base = P.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i]!;
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      let dx = b[0] - a[0];
      let dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      // Left of the walking direction (x east, z south): (dz, -dx).
      const nx = dz;
      const nz = -dx;
      const y = Math.max(0.004, groundAt(f, x, z)) + 0.006;
      for (const [s, c] of [
        [1, cl],
        [0, cl],
        [0, cr],
        [-1, cr],
      ] as const) {
        P.push(x, y, z);
        S.push(nx * s, nz * s, s === 0 ? 0 : 1);
        C.push(c.r, c.g, c.b);
      }
      if (i > 0) {
        const p0 = base + (i - 1) * 4;
        const p1 = base + i * 4;
        for (const [u, v] of [
          [0, 1],
          [2, 3],
        ] as const)
          I.push(p0 + u, p1 + u, p0 + v, p0 + v, p1 + u, p1 + v);
      }
    }
  }
  if (!I.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('side', new THREE.Float32BufferAttribute(S, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  g.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Lines run both ways, so their ribbons face both up and down.
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: { uWidth: borderWidth, uLift: borderLift },
    vertexShader: `
attribute vec3 side;
uniform float uWidth, uLift;
varying vec3 vColor;
varying float vEdge;
void main() {
  vec3 p = position + vec3(side.x, uLift, side.y * 1.0) * vec3(uWidth, 1.0, uWidth);
  vColor = color;
  vEdge = side.z;
  vec4 e = modelViewMatrix * vec4(p, 1.0);
  // Drawn as if a little nearer, so ridges and tree tops do not cut the line into dashes.
  e.xyz *= 0.972;
  gl_Position = projectionMatrix * e;
}`,
    fragmentShader: `
varying vec3 vColor;
varying float vEdge;
void main() {
  // Bright along the seam, a little darker and softer toward the outer edge.
  // (A thin firm line, then a wash of the realm's colour that fades inland.)
  float line = 1.0 - smoothstep(0.26, 0.36, vEdge);
  vec3 c = mix(vColor * 0.8, vColor * 1.05 + 0.03, line);
  gl_FragColor = vec4(c, mix(0.42 * (1.0 - vEdge) * (1.0 - vEdge * 0.5), 0.92, line));
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  return mesh;
}
