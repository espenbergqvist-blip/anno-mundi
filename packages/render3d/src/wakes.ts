/**
 * Foam wakes behind moving ships (Phase 14b). Display only: one instanced mesh, one draw call,
 * however many ships. Each wake is a flat V of foam lying on the water (sea level is y = 0)
 * behind the stern, with a churned trail down its middle; the foam drifts and breaks up, fades
 * towards the tail and with distance from the camera, and grows with the ship's speed.
 *
 * API:
 *
 *   const wakes = new Wakes(max);          // max: most wakes at once (default 256)
 *   scene.add(wakes.group);
 *   // every frame:
 *   wakes.begin();
 *   wakes.add(x, z, heading, speed, size);  // one call per moving ship
 *   wakes.end();
 *   // or, the same in one call: wakes.set([{ x, z, heading, speed, size }, ...]);
 *   wakes.update(seconds);                 // foam animation time
 *   wakes.group.visible = false;           // e.g. on Low graphics
 *   wakes.dispose();
 *
 * - x, z: the ship's centre in world units (the map's x/z; draw it at the copy of the world the
 *   ship model is drawn at, i.e. already wrapped near the camera);
 * - heading: the ship's turn about the vertical in radians, the same angle as its model's
 *   rotation.y when the bow points along +x (heading = atan2(-dz, dx) for travel along dx/dz);
 * - speed: world units per second (0 or less: no wake); the wake is fully grown at about 0.3;
 * - size: the ship's length in world units (default 0.3); the wake starts at its stern.
 */
import * as THREE from 'three';
import { sendUsed } from './geometry.ts';

export interface WakeSource {
  x: number;
  z: number;
  heading: number;
  speed: number;
  size?: number;
}

/** The wake's own length per unit of ship length, at full speed. */
const LENGTH = 3.2;

/**
 * A strip along the wake: u runs 0 (stern) to 1 (tail), v across −1..1. Local x points back
 * (−x is behind the ship), so the instance turn is the ship's heading.
 */
function wakeGeometry(): THREE.BufferGeometry {
  const NU = 10;
  const NV = 6;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU;
    for (let j = 0; j <= NV; j++) {
      const v = (j / NV) * 2 - 1;
      // The V opens at about 20 degrees each side (Kelvin's angle), from the hull's width.
      const half = 0.18 + u * 0.36 * LENGTH;
      pos.push(-u * LENGTH, 0, v * half);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < NU; i++)
    for (let j = 0; j < NV; j++) {
      const a = i * (NV + 1) + j;
      const b = a + NV + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const VERT = /* glsl */ `
attribute float aStrength;
varying vec2 vUv;
varying float vStrength;
varying vec3 vW;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  vStrength = aStrength;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  w.y = 0.003;
  vW = w.xyz;
  vec4 mvPosition = viewMatrix * w;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
uniform float uTime;
varying vec2 vUv;
varying float vStrength;
varying vec3 vW;
#include <fog_pars_fragment>
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float u = vUv.x;
  float v = abs(vUv.y);
  // How much of the wake there is: it shortens at low speed.
  float reach = 0.25 + 0.75 * vStrength;
  float along = u / reach;
  if (along > 1.0) discard;
  // The two arms of the V (the outer edge), thinning and spreading towards the tail.
  float armW = 0.12 + along * 0.2;
  float arm = smoothstep(1.0 - armW * 1.3, 1.0 - armW * 0.3, v) * (1.0 - smoothstep(0.9, 1.0, v));
  // The churned water straight behind the stern.
  float trail = (1.0 - smoothstep(0.08, 0.3 + along * 0.15, v)) * (1.0 - smoothstep(0.0, 0.7, along));
  // Foam that drifts back from the ship and breaks into patches (in world space, so it stays put).
  vec2 p = vW.xz * 24.0;
  float n = vn(p + vec2(uTime * 0.5, 0.0)) * 0.6 + vn(p * 2.3 - vec2(0.0, uTime * 0.8)) * 0.4;
  // Unbroken near the stern, breaking into patches towards the tail.
  float breakup = smoothstep(along * 0.7 - 0.1, along * 0.7 + 0.25, n);
  float foam = (arm * 0.8 + trail * 0.9) * mix(0.6, 1.0, n) * breakup;
  // Fades to the tail and near the stern's start (so it slips from under the hull).
  foam *= (1.0 - smoothstep(0.35, 1.0, along)) * smoothstep(0.0, 0.06, u);
  // Thin out with distance from the camera (the foam would only shimmer far away).
  float d = length(cameraPosition - vW);
  foam *= 1.0 - smoothstep(25.0, 60.0, d);
  float a = foam * (0.3 + 0.45 * vStrength);
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(0.9, 0.94, 0.96), a);
  #include <fog_fragment>
}`;

export class Wakes {
  readonly group = new THREE.Group();
  private readonly mesh: THREE.InstancedMesh;
  private readonly strength: THREE.InstancedBufferAttribute;
  private readonly material: THREE.ShaderMaterial;
  private readonly max: number;
  private n = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(max = 256) {
    this.max = max;
    const geo = wakeGeometry();
    this.strength = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    this.strength.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aStrength', this.strength);
    this.material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 } }]),
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      fog: true,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.material, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    // Above the water (drawn at renderOrder 1), below the ships' transparent bits.
    this.mesh.renderOrder = 2;
    this.group.add(this.mesh);
  }

  /** Starts a new frame's list of wakes. */
  begin(): void {
    this.n = 0;
  }

  /** One moving ship (see the API at the top of the file). */
  add(x: number, z: number, heading: number, speed: number, size = 0.3): void {
    if (speed <= 0 || this.n >= this.max) return;
    const k = Math.min(1, speed / 0.3);
    // Start at the stern (the ship's centre is half a length ahead).
    const back = size * 0.38;
    const c = Math.cos(heading);
    const sn = Math.sin(heading);
    this.p.set(x - c * back, 0, z + sn * back);
    this.q.setFromAxisAngle(this.up, heading);
    this.m.compose(this.p, this.q, this.s.set(size, 1, size));
    this.mesh.setMatrixAt(this.n, this.m);
    this.strength.setX(this.n, k);
    this.n++;
  }

  /** Ends the frame's list: the wakes added since `begin` are drawn. */
  end(): void {
    this.mesh.count = this.n;
    // (Kept visible when empty: its shader is compiled up front, not mid-pan.)
    sendUsed(this.mesh.instanceMatrix, this.n);
    sendUsed(this.strength, this.n);
  }

  /** The whole list in one call (begin, add each, end). */
  set(list: readonly WakeSource[]): void {
    this.begin();
    for (const w of list) this.add(w.x, w.z, w.heading, w.speed, w.size);
    this.end();
  }

  /** Foam animation time, in seconds. */
  update(t: number): void {
    this.material.uniforms['uTime']!.value = t;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
