/**
 * Bridges (landscape round 4, January 2027; display only): where a road crosses a river, a plain
 * bridge of stone or timber lies over it. One small shape for all of them, stretched to the river
 * and the road as both are drawn at this zoom. Where there are none (from further up, and without a
 * graphics chip) the river simply runs over the road.
 */
import * as THREE from 'three';
import type { HeightField } from './heights.ts';
import { groundAt } from './heights.ts';
import { riverMin } from './rivers.ts';
import type { Bridge } from './roadFile.ts';
import { roadWidth } from './roads.ts';

/** So many bridges at most are drawn at once, those nearest to the middle of the picture. */
const MOST = 160;
/** From this camera distance on they fade, and at the second they are gone. */
const FADE: readonly [number, number] = [34, 46];
/** Rivers wider than this (half, tiles) have a ferry: nobody bridged the lower Yangtze. */
const FERRY = 0.085;

/** A low arch: the deck and its two parapets, along x (-1 to 1) and across z (-1 to 1). */
function shape(): THREE.BufferGeometry {
  const pos: number[] = [];
  const tone: number[] = [];
  const idx: number[] = [];
  const STEPS = 4;
  // Across: outside foot, top of the parapet, inside of it, the deck, and the same again.
  const cut: readonly [z: number, y: number, tone: number][] = [
    [-1.0, -0.9, 0.42],
    [-1.0, 0.42, 0.78],
    [-0.72, 0.42, 1.12],
    [-0.72, 0.0, 0.8],
    [0.72, 0.0, 0.95],
    [0.72, 0.42, 1.12],
    [1.0, 0.42, 0.9],
    [1.0, -0.9, 0.5],
  ];
  for (let i = 0; i <= STEPS; i++) {
    const x = (i / STEPS) * 2 - 1;
    for (const [z, y, t] of cut) {
      pos.push(x, y + (1 - x * x) * 0.9, z);
      tone.push(t);
    }
  }
  const n = cut.length;
  for (let i = 0; i < STEPS; i++)
    for (let k = 0; k < n - 1; k++) {
      const [a, b] = [i * n + k, (i + 1) * n + k];
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  g.setIndex(idx);
  return g;
}

export interface BridgeLook {
  /** The road's width factor (0: the realm knows of no road here), and whether it is paved. */
  width: number;
  paved: boolean;
}

export class Bridges {
  readonly mesh: THREE.InstancedMesh;
  private readonly all: readonly Bridge[];
  private readonly high = new Map<Bridge, number>();
  private last = '';
  private stale = true;

  constructor(
    bridges: readonly Bridge[],
    private readonly f: HeightField,
    private readonly cols: number,
    private readonly look: (b: Bridge) => BridgeLook,
    uniforms: Record<string, { value: unknown }>,
  ) {
    this.all = bridges.filter((b) => b.half <= FERRY);
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...uniforms, uRoad: roadWidth, uMin: riverMin, uFade: { value: 1 } },
      vertexShader: /* glsl */ `
attribute float tone;
uniform float uRoad, uMin;
varying float vTone;
varying vec3 vKind;
varying vec2 vAt;
void main() {
  // instanceColor: half the river, the road's width factor, stone (1) or timber (0).
  vKind = instanceColor;
  float river = max(vKind.x, uMin * (0.72 + 13.0 * vKind.x)) * 1.25;
  float road = max(uRoad * vKind.y * 1.15, 0.022);
  float along = river + road * 1.3;
  vec3 p = vec3(position.x * along, position.y * max(0.026, road * 0.55), position.z * road);
  vTone = tone;
  vAt = vec2(p.x, p.z);
  vec4 e = modelViewMatrix * (instanceMatrix * vec4(p, 1.0));
  // (As near to the camera as the road that leads to it, see roads.ts.)
  e.xyz *= 1.0 - clamp(0.32 / max(1.0, -e.z), 0.0035, 0.05);
  gl_Position = projectionMatrix * e;
}`,
      fragmentShader: /* glsl */ `
uniform float uFade;
varying float vTone;
varying vec3 vKind;
varying vec2 vAt;
void main() {
  if (vKind.y <= 0.0) discard;
  // (It thins out point by point: see-through things are drawn in another turn.)
  if (fract(dot(floor(gl_FragCoord.xy), vec2(0.7548777, 0.5698403))) > uFade) discard;
  float plank = smoothstep(0.25, 0.5, abs(fract(vAt.x * 95.0) - 0.5) * 2.0);
  vec3 wood = vec3(0.30, 0.245, 0.17) * mix(0.66, 1.06, plank);
  vec3 stone = vec3(0.47, 0.44, 0.37);
  gl_FragColor = vec4(mix(wood, stone, vKind.z) * vTone, 1.0);
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.InstancedMesh(shape(), material, MOST);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** The roads look different now, or the ground has moved. */
  renew(ground = false): void {
    if (ground) this.high.clear();
    this.stale = true;
  }

  /** Lays out the bridges round the middle of the picture. */
  place(x: number, z: number, dist: number): void {
    const fade = 1 - THREE.MathUtils.smoothstep(dist, FADE[0], FADE[1]);
    this.mesh.visible = fade > 0.01 && this.all.length > 0;
    if (!this.mesh.visible) return;
    (this.mesh.material as THREE.ShaderMaterial).uniforms['uFade']!.value = fade;
    // (Anew only when the camera has gone some way.)
    const reach = dist * 1.9 + 2;
    const here = `${Math.round((x / reach) * 8)} ${Math.round((z / reach) * 8)} ${Math.round(Math.log2(dist) * 3)}`;
    if (here === this.last && !this.stale) return;
    this.last = here;
    this.stale = false;
    const near: { b: Bridge; x: number; d: number }[] = [];
    for (const b of this.all) {
      if (Math.abs(b.z - z) > reach) continue;
      const bx = b.x + Math.round((x - b.x) / this.cols) * this.cols;
      const d = Math.hypot(bx - x, b.z - z);
      if (d < reach) near.push({ b, x: bx, d });
    }
    near.sort((p, q) => p.d - q.d);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const { b, x: bx } of near) {
      if (n >= MOST) break;
      const { width, paved } = this.look(b);
      if (width <= 0) continue;
      let y = this.high.get(b);
      if (y === undefined) this.high.set(b, (y = Math.max(0.004, groundAt(this.f, b.x, b.z))));
      m.makeRotationY(-b.angle).setPosition(bx, y + 0.012, b.z);
      this.mesh.setMatrixAt(n, m);
      this.mesh.instanceColor!.setXYZ(n++, b.half, width, paved ? 1 : 0);
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
