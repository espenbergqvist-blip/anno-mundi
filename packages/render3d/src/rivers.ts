/**
 * Rivers on the 3D map (Phase 10; rebuilt in Phase 18a). The network (riverNetwork.ts) gives each
 * river its course, direction and width; here each is a ribbon of moving water lying in the valley
 * the landform keeps for it. The water runs downstream, small streams are narrow, and the ribbons
 * keep at least a hair's width on screen so rivers can be followed from far out.
 */
import * as THREE from 'three';
import { heightAt, type HeightField } from './heights.ts';
import { shoreAt } from './landform.ts';
import type { River } from './riverNetwork.ts';

/** Narrowest half-width drawn, in world units (grows with the camera distance). */
export const riverMin = { value: 0.01 };
export const riverTime = { value: 0 };

const uniforms = {
  uKnown: { value: null as THREE.Texture | null },
  uSight: { value: null as THREE.Texture | null },
  uFogOn: { value: 0 },
  uTiles: { value: new THREE.Vector2(1, 1) },
  uWaves: { value: null as THREE.Texture | null },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uMin: riverMin,
  uTime: riverTime,
  uFrost: { value: new THREE.Vector2(-1, -1) },
  ...THREE.UniformsLib.fog,
};

let material: THREE.ShaderMaterial | null = null;
function riverMaterial(): THREE.ShaderMaterial {
  material ??= new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
attribute vec3 side; // across the river (x, z) and half its width
attribute vec3 flow; // across (−1…1), along (tiles), how far it has opened into the sea
uniform float uMin;
varying vec3 vFlow;
varying vec3 vW;
varying float vHalf;
#include <fog_pars_vertex>
void main() {
  float half_ = max(side.z, uMin * (0.35 + 7.0 * side.z));
  vec4 w = modelMatrix * vec4(position + vec3(side.x, 0.0, side.y) * half_ * flow.x, 1.0);
  vW = w.xyz;
  vFlow = flow;
  vHalf = half_;
  vec4 mvPosition = viewMatrix * w;
  // Drawn a touch nearer to the camera than it lies, so coarser far ground never covers it.
  mvPosition.xyz *= 0.9955;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */ `
uniform sampler2D uKnown, uSight, uWaves;
uniform float uFogOn, uTime;
uniform vec2 uTiles;
uniform vec3 uSun;
varying vec3 vFlow;
varying vec3 vW;
varying float vHalf;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec2 uv = vec2(mod(vW.x, uTiles.x), vW.z) / uTiles;
  if (uFogOn > 0.0 && texture2D(uKnown, uv).r < 0.62) discard;
  float px = length(fwidth(vW.xz));
  float close = 1.0 - smoothstep(0.012, 0.05, px);
  float e = abs(vFlow.x);
  // Ripples drawn out along the current, faster in midstream.
  vec2 q = vec2(vFlow.x * vHalf * 60.0, vFlow.y * 16.0 - uTime * 1.6);
  vec2 s = (texture2D(uWaves, q / 256.0).rg - 0.5) + (texture2D(uWaves, (q * vec2(2.3, 1.7) - vec2(0.0, uTime)) / 256.0).rg - 0.5) * 0.7;
  vec3 n = normalize(vec3(s.x * 0.9 * close, 1.0, s.y * 0.9 * close));
  vec3 v = normalize(cameraPosition - vW);
  vec3 col = mix(vec3(0.030, 0.105, 0.125), vec3(0.075, 0.150, 0.135), smoothstep(0.35, 1.0, e));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(v, n), 0.0), 5.0);
  col = mix(col, vec3(0.42, 0.54, 0.64), clamp(fres * 1.5, 0.0, 0.6));
  col += vec3(0.05, 0.07, 0.075) * smoothstep(0.1, 0.28, s.x + s.y) * close;
  col += vec3(1.0, 0.93, 0.8) * pow(max(dot(n, normalize(uSun + v)), 0.0), 120.0) * 1.6 * close;
  if (uFogOn > 0.0) {
    float vis = texture2D(uSight, uv).r;
    float g = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(mix(col, vec3(g), 0.5) * vec3(0.72, 0.76, 0.84) + vec3(0.02, 0.025, 0.04), col, smoothstep(0.45, 0.95, vis));
  }
  // Soft, damp banks; the mouth melts into the sea.
  float a = (1.0 - smoothstep(0.72, 1.0, e)) * 0.96 * (1.0 - vFlow.z);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
  return material;
}

/** Shares what the realm knows and sees, the wave texture and the sun with the rivers. */
export function linkRivers(o: {
  known: THREE.Texture;
  sight: THREE.Texture;
  fogOn: { value: number };
  waves: THREE.Texture;
  sun: THREE.Vector3;
  cols: number;
  rows: number;
}): void {
  const u = riverMaterial().uniforms;
  u['uKnown']!.value = o.known;
  u['uSight']!.value = o.sight;
  u['uFogOn'] = o.fogOn;
  u['uWaves']!.value = o.waves;
  u['uSun']!.value = o.sun;
  (u['uTiles']!.value as THREE.Vector2).set(o.cols, o.rows);
}

interface Run {
  river: River;
  from: number;
  to: number;
  shift: number;
}
const runCache = new WeakMap<River[], Map<number, Run[]>>();
/** The stretches of river in each chunk (each piece belongs to the chunk its start lies in). */
function runs(rivers: River[], cols: number, chunk: number): Map<number, Run[]> {
  const hit = runCache.get(rivers);
  if (hit) return hit;
  const out = new Map<number, Run[]>();
  for (const river of rivers) {
    let cur: Run | null = null;
    let curKey = -1;
    for (let i = 0; i < river.pts.length - 1; i++) {
      const [x, z] = river.pts[i]!;
      const wrapped = ((x % cols) + cols) % cols;
      const shift = Math.round(wrapped - x);
      const k = Math.floor(z / chunk) * 4096 + Math.floor(wrapped / chunk);
      if (cur && k === curKey && cur.shift === shift) cur.to = i + 1;
      else {
        cur = { river, from: i, to: i + 1, shift };
        curKey = k;
        (out.get(k) ?? out.set(k, []).get(k)!).push(cur);
      }
    }
  }
  runCache.set(rivers, out);
  return out;
}

export function riverMesh(
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
): THREE.Mesh | null {
  if (!f.rivers) return null;
  const pos: number[] = [];
  const side: number[] = [];
  const flow: number[] = [];
  const idx: number[] = [];
  for (const { river, from, to, shift } of runs(f.rivers, f.w / f.per, chunk).get(cy * 4096 + cx) ??
    []) {
    const { pts, half, along } = river;
    let prev = -1;
    for (let i = from; i <= to; i++) {
      const [x, z] = pts[i]!;
      const [px, pz] = pts[Math.max(0, i - 1)]!;
      const [qx, qz] = pts[Math.min(pts.length - 1, i + 1)]!;
      const len = Math.hypot(qx - px, qz - pz) || 1;
      const nx = -(qz - pz) / len;
      const nz = (qx - px) / len;
      const s = f.form ? shoreAt(f.form, x, z) : 1;
      const open = Math.min(1, Math.max(0, (0.12 - s) / 0.3));
      if (open >= 1) {
        prev = -1;
        continue;
      }
      const w = half[i]!;
      const base = pos.length / 3;
      const mid = heightAt(f, x, z);
      for (const e of [-1, 1]) {
        const y = Math.max(mid, heightAt(f, x + nx * w * e, z + nz * w * e));
        pos.push(x + shift, Math.max(0.004, y) + 0.004, z);
        side.push(nx, nz, w);
        flow.push(e, along[i]!, open);
      }
      // Wound to face up, seen from above.
      if (prev >= 0) idx.push(prev, prev + 1, base, prev + 1, base + 1, base);
      prev = base;
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('side', new THREE.Float32BufferAttribute(side, 3));
  g.setAttribute('flow', new THREE.Float32BufferAttribute(flow, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 1;
  const m = riverMaterial();
  m.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, m);
  mesh.renderOrder = 1.5;
  return mesh;
}
