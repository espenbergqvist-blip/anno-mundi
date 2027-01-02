/**
 * Rivers on the 3D map (Phase 10; rebuilt in Phase 18a and again in January 2027). The network
 * (riverNetwork.ts) gives each river its course, direction, width and colour; here each is drawn
 * twice: first its banks (gravel bars inside the bends, damp dark earth outside), then the moving
 * water on top, so that where two rivers meet no bank lies across the water. Both lie in the valley
 * the landform keeps for them. Brooks fade away with distance; great rivers keep at least a hair's
 * width on screen, so they can be followed from far out.
 */
import * as THREE from 'three';
import { paperMix } from './clouds.ts';
import { heightAt, type HeightField } from './heights.ts';
import { shoreAt, type Landform } from './landform.ts';
import type { River } from './riverNetwork.ts';
import { seasonW } from './seasons.ts';

/** Narrowest half-width drawn, in world units (grows with the camera distance). */
export const riverMin = { value: 0.01 };
export const riverTime = { value: 0 };

const uniforms = {
  uKnown: { value: null as THREE.Texture | null },
  uSight: { value: null as THREE.Texture | null },
  uFogOn: { value: 0 },
  uTiles: { value: new THREE.Vector2(1, 1) },
  uEquatorRow: { value: 0 },
  uWaves: { value: null as THREE.Texture | null },
  uSun: { value: new THREE.Vector3(0, 1, 0) },
  uMin: riverMin,
  uTime: riverTime,
  uPaper: paperMix,
  uSeasonW: seasonW,
  ...THREE.UniformsLib.fog,
};

/** Width of the ribbons against the water's own: the water's edge wanders inside. */
const WATER_ROOM = 1.3;
/** And room for the dark rim of its banks, half-widths of the water and picture points. */
const RIM = 0.45;

const vertexShader = /* glsl */ `
attribute vec3 side; // across the river (x, z) and half its width
attribute vec4 flow; // across (−1…1), along (tiles), how far it has opened into the sea, bend
attribute vec3 hue;
uniform float uMin;
varying vec4 vFlow;
varying vec3 vW;
varying vec3 vHue;
varying vec2 vHalf; // half the water's width as drawn, and how much of the river shows
#include <fog_pars_vertex>
void main() {
  // Great rivers stay wide enough to see; brooks fade away instead.
  // (uMin: about one picture point and a tenth. The smallest river that shows has two and a half
  // of them across, the great ones up to six.)
  float half_ = max(side.z, uMin * (0.72 + 13.0 * side.z) * smoothstep(0.0, 0.012, side.z));
  float shown = smoothstep(0.06, 0.4, side.z / (min(uMin, 0.19) * 0.42));
#ifdef BANKS
  float reach = half_ * 1.5 + 0.022;
#else
  float reach = half_ * ${(WATER_ROOM + RIM).toFixed(2)} + uMin * 0.9;
#endif
  vec4 w = modelMatrix * vec4(position + vec3(side.x, 0.0, side.y) * reach * flow.x, 1.0);
  vW = w.xyz;
  vFlow = flow;
  vFlow.x *= reach / half_;
  vHue = hue;
  vHalf = vec2(half_, shown);
  vec4 mvPosition = viewMatrix * w;
  // Drawn a touch nearer to the camera than it lies, so coarser far ground (and the rock that a
  // mesh of quarter tiles leaves standing in a gorge) never covers it.
  mvPosition.xyz *= 1.0 - max(0.0045, min(0.03, 0.085 / max(1.0, -mvPosition.z)));
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D uKnown, uSight, uWaves;
uniform float uFogOn, uTime, uPaper, uEquatorRow;
uniform vec2 uTiles;
uniform vec3 uSun;
uniform vec4 uSeasonW;
varying vec4 vFlow;
varying vec3 vW;
varying vec3 vHue;
varying vec2 vHalf;
#include <common>
#include <fog_pars_fragment>
float grain(vec2 p) { return texture2D(uWaves, p / 256.0).b; }
void main() {
  vec2 uv = vec2(mod(vW.x, uTiles.x), vW.z) / uTiles;
  if (uFogOn > 0.0 && texture2D(uKnown, uv).r < 0.62) discard;
  float px = length(fwidth(vW.xz));
  float close = 1.0 - smoothstep(0.012, 0.05, px);
  float side_ = sign(vFlow.x);
  // The two banks run in and out, each in its own way.
  float shape = grain(vec2(vFlow.y * 5.0, side_ * 31.0 + 7.0)) * 0.6 + grain(vec2(vFlow.y * 17.0, side_ * 53.0)) * 0.4;
  float bend = clamp(vFlow.w, -1.0, 1.0);
  float inner = clamp(bend * side_, -1.0, 1.0); // 1: inside of a bend, where the gravel gathers
  float edge = 1.0 + (shape - 0.5) * 0.55 * smoothstep(0.0, 0.02, 0.05 - px) - 0.16 * max(inner, 0.0) + 0.06 * max(-inner, 0.0);
  // (A great river never keeps one width for long: narrows, and broad reaches.)
  edge *= mix(1.0, mix(0.66, 1.04, smoothstep(0.3, 0.7, grain(vec2(vFlow.y * 1.7, 47.0)))), smoothstep(0.02, 0.05, vHalf.x));
  float e = abs(vFlow.x) / edge;
  float winter = mix(uSeasonW.y, uSeasonW.w, step(vW.z, uEquatorRow)) * smoothstep(46.0, 57.0, abs(uEquatorRow - vW.z) * 360.0 / uTiles.x);
#ifdef BANKS
  float off = (abs(vFlow.x) - edge) * vHalf.x; // tiles from the water's edge
  float wide = vHalf.x * (0.35 + 0.75 * max(inner, 0.0)) + 0.012;
  float torn = grain(vW.xz * 21.0) * 0.6 + grain(vW.xz * 57.0) * 0.4;
  float a = 1.0 - smoothstep(0.15, 1.0, off / wide + (torn - 0.5) * 0.9);
  // Pale gravel inside the bends, dark damp earth outside.
  vec3 bar = vec3(0.37, 0.32, 0.215) * (0.72 + 0.5 * torn);
  vec3 damp = vec3(0.115, 0.105, 0.062) * (0.75 + 0.5 * torn);
  float gravel = smoothstep(0.12, 0.5, inner + (shape - 0.5) * 0.5) * smoothstep(0.012, 0.03, vHalf.x);
  // (Here and there only: a bar in every bend makes a row of dashes.)
  gravel *= smoothstep(0.38, 0.6, grain(vec2(vFlow.y * 1.3, side_ * 17.0 + 90.0)));
  vec3 col = mix(damp, bar, gravel * 0.85);
  a *= mix(0.55, 0.85, gravel) * (1.0 - smoothstep(0.02, 0.05, px)) * (1.0 - 0.6 * winter);
  a *= 1.0 - uPaper;
#else
  // Ripples drawn out along the current, faster in midstream.
  vec2 q = vec2(vFlow.x * vHalf.x * 60.0, vFlow.y * 16.0 - uTime * 1.6);
  vec2 s = (texture2D(uWaves, q / 256.0).rg - 0.5) + (texture2D(uWaves, (q * vec2(2.3, 1.7) - vec2(0.0, uTime)) / 256.0).rg - 0.5) * 0.7;
  vec3 n = normalize(vec3(s.x * 0.5 * close, 1.0, s.y * 0.5 * close));
  vec3 v = normalize(cameraPosition - vW);
  // Deep in midstream and under the outer bank, shallow over the bars.
  float deep = 1.0 - smoothstep(0.25, 1.0, e + 0.35 * inner * e);
  // (Less blue than its name: the light and the sky's shine add that themselves.)
  vec3 col = vHue * vec3(0.92, 0.94, 0.92) * mix(1.2, 0.78, deep);
  // (River water, not a swimming pool's: a good part of its colour is grey. In the cold months it is
  // darker and colder still.)
  float cold = mix(uSeasonW.y, uSeasonW.w, step(vW.z, uEquatorRow)) * smoothstep(30.0, 42.0, abs(uEquatorRow - vW.z) * 360.0 / uTiles.x);
  col = mix(col, vec3(0.90, 1.0, 1.05) * dot(col, vec3(0.3, 0.55, 0.15)), 0.34 + 0.14 * cold);
  // (From afar only a thread of it is left, which has to stand out from woods and meadows.)
  col = mix(col * 0.62 + vec3(0.0, 0.034, 0.125), col, smoothstep(0.1, 1.0, close));
  // (From afar they keep more light: dark on dark winter woods they were gone.)
  col *= mix(vec3(1.0), vec3(0.50, 0.58, 0.66), cold * mix(0.25, 1.0, close));
  col = mix(col, vec3(0.36, 0.33, 0.23), (1.0 - smoothstep(0.02, 0.35, 1.0 - e)) * max(inner, 0.0) * 0.5 * close);
  col *= 1.0 + 0.5 * (s.x + s.y) * close;
  float fres = 0.02 + 0.98 * pow(1.0 - max(dot(v, n), 0.0), 5.0);
  col = mix(col, vec3(0.40, 0.50, 0.58), clamp(fres, 0.0, 0.5));
  col += vec3(1.0, 0.93, 0.8) * pow(max(dot(n, normalize(uSun + v)), 0.0), 90.0) * 0.35 * close;
  // Ice along the banks in the cold of winter.
  col = mix(col, vec3(0.62, 0.70, 0.75), winter * smoothstep(0.35, 0.8, e + (shape - 0.5) * 0.8) * 0.75);
  col = mix(col, vec3(0.16, 0.24, 0.30), uPaper * 0.85);
  // A sheen down the middle, as the sky lies on moving water, and the banks' dark rim: together
  // they tell a river from a road on any ground, and in snow.
  float far_ = 1.0 - close;
  col += vec3(0.055, 0.085, 0.10) * (1.0 - smoothstep(0.05, 0.55, abs(vFlow.x + 0.18) / edge)) * far_ * (1.0 - uPaper) * (1.0 - 0.7 * max(winter, cold));
  float w_ = fwidth(e);
  float soft = clamp(w_ * 1.2, 0.06, 0.5);
  float a = 1.0 - smoothstep(1.0 - soft, 1.0, e);
  float rimW = max(${RIM.toFixed(2)} * 0.8, w_ * 1.1);
  float rim = (1.0 - smoothstep(0.25, 1.0, (e - 1.0 + soft * 0.5) / rimW)) * 0.5 * far_ * (1.0 - uPaper);
  vec3 bankTone = vec3(0.045, 0.062, 0.050);
  col = mix(bankTone, col, a);
  a = max(a, rim);
#endif
  if (uFogOn > 0.0) {
    float vis = texture2D(uSight, uv).r;
    float g = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(mix(col, vec3(g), 0.5) * vec3(0.72, 0.76, 0.84) + vec3(0.02, 0.025, 0.04), col, smoothstep(0.45, 0.95, vis));
  }
  // The mouth melts into the sea.
  a *= (1.0 - vFlow.z) * vHalf.y * (1.0 - smoothstep(0.55, 0.98, uPaper));
  if (a < 0.004) discard;
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

let materials: [banks: THREE.ShaderMaterial, water: THREE.ShaderMaterial] | null = null;
function riverMaterials(): [banks: THREE.ShaderMaterial, water: THREE.ShaderMaterial] {
  const made = (banks: boolean) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: true,
      side: THREE.DoubleSide,
      uniforms,
      defines: banks ? { BANKS: '' } : {},
      vertexShader,
      fragmentShader,
    });
  materials ??= [made(true), made(false)];
  return materials;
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
  equatorRow: number;
}): void {
  for (const m of riverMaterials()) {
    const u = m.uniforms;
    u['uKnown']!.value = o.known;
    u['uSight']!.value = o.sight;
    u['uFogOn'] = o.fogOn;
    u['uWaves']!.value = o.waves;
    u['uSun']!.value = o.sun;
    u['uEquatorRow']!.value = o.equatorRow;
    (u['uTiles']!.value as THREE.Vector2).set(o.cols, o.rows);
  }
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

/** The last stretch from the corner of its tiles to the drawn sea, if the coast runs further out. */
const toSea = new WeakMap<River, [number, number][]>();
function seaward(l: Landform, river: River): [number, number][] {
  const hit = toSea.get(river);
  if (hit) return hit;
  const out: [number, number][] = [];
  let [x, z] = river.pts.at(-1)!;
  const [px, pz] = river.pts.at(-3) ?? river.pts[0]!;
  const len = Math.hypot(x - px, z - pz) || 1;
  let [dx, dz] = [(x - px) / len, (z - pz) / len];
  for (let i = 0; i < 16 && shoreAt(l, x, z) > -0.3; i++) {
    // Downhill on the shoreline's own scale, turning only gradually.
    const gx = shoreAt(l, x - 0.15, z) - shoreAt(l, x + 0.15, z);
    const gz = shoreAt(l, x, z - 0.15) - shoreAt(l, x, z + 0.15);
    const g = Math.hypot(gx, gz);
    if (g > 1e-4) {
      dx += (gx / g) * 0.5;
      dz += (gz / g) * 0.5;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d;
      dz /= d;
    }
    x += dx * 0.1;
    z += dz * 0.1;
    out.push([x, z]);
  }
  toSea.set(river, out);
  return out;
}

/** The rivers of a chunk: their water, with the banks as a child that is drawn before it. */
export function riverMesh(
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
): THREE.Mesh | null {
  if (!f.rivers) return null;
  const part = () => ({
    pos: [] as number[],
    side: [] as number[],
    flow: [] as number[],
    hue: [] as number[],
    idx: [] as number[],
  });
  const [banks, water] = [part(), part()];
  const BANK = [-1, -0.45, 0.45, 1];
  for (const { river, from, to, shift } of runs(f.rivers, f.w / f.per, chunk).get(cy * 4096 + cx) ??
    []) {
    const { half, along, hue } = river;
    const end = river.pts.length - 1;
    const more = f.form && river.mouth && to === end ? seaward(f.form, river) : [];
    const pts = more.length ? [...river.pts, ...more] : river.pts;
    let prev: [number, number] | null = null;
    let far = along[from]!;
    for (let i = from; i <= to + more.length; i++) {
      const k = Math.min(i, end);
      const [x, z] = pts[i]!;
      const [px, pz] = pts[Math.max(0, i - 1)]!;
      const [qx, qz] = pts[Math.min(pts.length - 1, i + 1)]!;
      const len = Math.hypot(qx - px, qz - pz) || 1;
      const nx = -(qz - pz) / len;
      const nz = (qx - px) / len;
      far = i <= end ? along[i]! : far + 0.1;
      const s = f.form ? shoreAt(f.form, x, z) : 1;
      const open = Math.min(1, Math.max(0, (0.02 - s) / 0.24));
      if (open >= 1) {
        prev = null;
        continue;
      }
      const w = half[k]!;
      // How sharply it turns here, and to which side (over about a tile, so it does not flicker).
      const [ax, az] = pts[Math.max(0, i - 3)]!;
      const [bx, bz] = pts[Math.min(pts.length - 1, i + 3)]!;
      const turn = ((x - ax) * (bz - z) - (z - az) * (bx - x)) / (0.02 + len * len);
      const mid = heightAt(f, x, z);
      const at: [number, number] = [banks.pos.length / 3, water.pos.length / 3];
      const reach = w * 1.5 + 0.022;
      for (const e of BANK) {
        const y = Math.max(mid - 0.01, heightAt(f, x + nx * reach * e, z + nz * reach * e));
        banks.pos.push(x + shift, Math.max(0.004, y) + 0.003, z);
        banks.side.push(nx, nz, w);
        banks.flow.push(e, far, open, turn);
        banks.hue.push(0, 0, 0);
      }
      const y = Math.max(
        mid,
        heightAt(f, x + nx * w, z + nz * w),
        heightAt(f, x - nx * w, z - nz * w),
      );
      for (const e of [-1, 1]) {
        water.pos.push(x + shift, Math.max(0.004, y) + 0.004, z);
        water.side.push(nx, nz, w);
        water.flow.push(e, far, open, turn);
        water.hue.push(hue[k * 3]!, hue[k * 3 + 1]!, hue[k * 3 + 2]!);
      }
      // Wound to face up, seen from above.
      const strip = (idx: number[], a: number, b: number, n: number) => {
        for (let j = 0; j < n - 1; j++)
          idx.push(a + j, a + j + 1, b + j, a + j + 1, b + j + 1, b + j);
      };
      if (prev) {
        strip(banks.idx, prev[0], at[0], BANK.length);
        strip(water.idx, prev[1], at[1], 2);
      }
      prev = at;
    }
  }
  if (!water.idx.length) return null;
  const [bankMat, waterMat] = riverMaterials();
  const mesh = (p: typeof banks, m: THREE.Material, order: number) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(p.side, 3));
    g.setAttribute('flow', new THREE.Float32BufferAttribute(p.flow, 4));
    g.setAttribute('hue', new THREE.Float32BufferAttribute(p.hue, 3));
    g.setIndex(p.idx);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += 1;
    const o = new THREE.Mesh(g, m);
    o.renderOrder = order;
    return o;
  };
  const top = mesh(water, waterMat, 1.5);
  const under = mesh(banks, bankMat, 1.4);
  // (Whoever throws the water away throws the banks away with it.)
  top.geometry.addEventListener('dispose', () => under.geometry.dispose());
  top.add(under);
  return top;
}
