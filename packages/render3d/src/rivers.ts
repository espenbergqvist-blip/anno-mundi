/**
 * Rivers on the 3D map (Phase 10): ribbons along the tile edges the map marks as rivers.
 * Phase 17c-1: the edges are joined into lines and their corners rounded off, so rivers wind
 * instead of stepping along the tile grid; the ribbons face up (before, they faced down and were
 * never seen from above).
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { heightAt, type HeightField } from './heights.ts';

const RIVER_MAT = new THREE.MeshStandardMaterial({
  color: 0x4a7fae,
  roughness: 0.3,
  metalness: 0.05,
  emissive: 0x0b2440,
  emissiveIntensity: 0.35,
});
/**
 * Phase 17c-3 (J3): what the realm knows, so rivers vanish on never-known land (see
 * `linkRiverFog`). Since the old-chart look (6 December 2026) this is the softened field the chart's
 * edge follows (`knownField`), so rivers stop just inside the inked edge.
 */
const riverFog = {
  uFog: { value: null as THREE.Texture | null },
  uFogOn: { value: 0 },
  uTiles: { value: new THREE.Vector2(1, 1) },
};
RIVER_MAT.onBeforeCompile = (shader) => {
  Object.assign(shader.uniforms, riverFog);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vRiverW;')
    .replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvRiverW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      '#include <common>\nvarying vec3 vRiverW;\nuniform sampler2D uFog;\nuniform float uFogOn;\nuniform vec2 uTiles;',
    )
    .replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
  if (uFogOn > 0.0 && texture2D(uFog, vec2(mod(vRiverW.x, uTiles.x), vRiverW.z) / uTiles).r < 0.62) discard;`,
    );
};
RIVER_MAT.customProgramCacheKey = () => 'river-fog';

/** Shares what the realm knows with the rivers (the ground's softened field and fog switch). */
export function linkRiverFog(
  fog: THREE.Texture,
  fogOn: { value: number },
  cols: number,
  rows: number,
): void {
  riverFog.uFog.value = fog;
  riverFog.uFogOn = fogOn;
  riverFog.uTiles.value.set(cols, rows);
}

const HALF = 0.06;
/** Corner-cutting passes (Chaikin): each rounds the corners a little more. */
const SMOOTHING = 4;
/** How far the drawn river wanders off the tile edges, in tiles (display only). */
const MEANDER = 0.12;

type Pt = readonly [number, number];

/** The river edges of a chunk joined into lines of tile corners (x, z), longest runs first. */
export function riverLines(map: MapInput, cx: number, cy: number, chunk: number): Pt[][] {
  const key = (x: number, z: number) => x * 65536 + z;
  const nodes = new Map<number, number[]>();
  const segs: [number, number][] = [];
  const link = (a: number, b: number) => {
    const i = segs.length;
    segs.push([a, b]);
    for (const k of [a, b]) {
      const l = nodes.get(k);
      if (l) l.push(i);
      else nodes.set(k, [i]);
    }
  };
  const col0 = cx * chunk;
  const row0 = cy * chunk;
  for (let r = row0; r < Math.min(map.rows, row0 + chunk); r++)
    for (let c = col0; c < Math.min(map.cols, col0 + chunk); c++) {
      const fl = map.flags[r * map.cols + c]!;
      if (fl & map.flagBits.riverEast) link(key(c + 1, r), key(c + 1, r + 1));
      if (fl & map.flagBits.riverSouth) link(key(c, r + 1), key(c + 1, r + 1));
    }
  const used = new Uint8Array(segs.length);
  const toPt = (k: number): Pt => [Math.floor(k / 65536), k % 65536];
  const walk = (start: number, first: number): Pt[] => {
    const line: Pt[] = [toPt(start)];
    let at = start;
    let s: number | undefined = first;
    while (s !== undefined && !used[s]) {
      used[s] = 1;
      const [a, b] = segs[s]!;
      at = a === at ? b : a;
      line.push(toPt(at));
      const next = nodes.get(at)!;
      // Carry on through a node with exactly two edges; stop at forks and ends.
      s = next.length === 2 ? next.find((i) => !used[i]) : undefined;
    }
    return line;
  };
  const lines: Pt[][] = [];
  // Lines start at ends and forks first, then any loops are left.
  const starts = [...nodes.keys()].sort((a, b) => a - b);
  for (const k of starts) {
    const l = nodes.get(k)!;
    if (l.length === 2) continue;
    for (const s of l) if (!used[s]) lines.push(walk(k, s));
  }
  for (const k of starts) for (const s of nodes.get(k)!) if (!used[s]) lines.push(walk(k, s));
  return lines;
}

/** Rounds a line's corners (Chaikin's corner cutting), keeping its two ends where they are. */
export function smoothLine(line: readonly Pt[], passes = SMOOTHING): Pt[] {
  let pts: Pt[] = [...line];
  for (let p = 0; p < passes && pts.length > 2; p++) {
    const out: Pt[] = [pts[0]!];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i]!;
      const [x1, z1] = pts[i + 1]!;
      if (i > 0) out.push([x0 * 0.75 + x1 * 0.25, z0 * 0.75 + z1 * 0.25]);
      if (i < pts.length - 2) out.push([x0 * 0.25 + x1 * 0.75, z0 * 0.25 + z1 * 0.75]);
    }
    out.push(pts[pts.length - 1]!);
    pts = out;
  }
  return pts;
}

export function riverMesh(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
): THREE.Mesh | null {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const raw of riverLines(map, cx, cy, chunk)) {
    // Every other corner of the tile staircase, so steps become slopes; then rounded, with midpoints
    // so the ribbon follows the ground, and a gentle fixed meander (display only).
    const sparse = raw.filter((_, i) => i % 2 === 0 || i === raw.length - 1);
    const dense: Pt[] = [];
    for (let i = 0; i < sparse.length; i++) {
      if (i > 0) {
        const [x0, z0] = sparse[i - 1]!;
        const [x1, z1] = sparse[i]!;
        dense.push([(x0 + x1) / 2, (z0 + z1) / 2]);
      }
      dense.push(sparse[i]!);
    }
    const line = smoothLine(dense).map(([x, z], i, all): Pt => {
      if (i === 0 || i === all.length - 1) return [x, z];
      const w = MEANDER * (Math.sin(x * 1.9 + z * 0.7) + 0.6 * Math.sin(z * 2.3 - x * 1.1));
      return [x + w * 0.6, z + w];
    });
    const base = pos.length / 3;
    for (let i = 0; i < line.length; i++) {
      const [x, z] = line[i]!;
      const [px, pz] = line[Math.max(0, i - 1)]!;
      const [qx, qz] = line[Math.min(line.length - 1, i + 1)]!;
      const dx = qx - px;
      const dz = qz - pz;
      const len = Math.hypot(dx, dz) || 1;
      const nx = (-dz / len) * HALF;
      const nz = (dx / len) * HALF;
      const y = Math.max(0.005, heightAt(f, x, z)) + 0.015;
      pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
    }
    for (let i = 0; i < line.length - 1; i++) {
      const a = base + i * 2;
      // Wound to face up, seen from above.
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, RIVER_MAT);
  mesh.receiveShadow = true;
  return mesh;
}
